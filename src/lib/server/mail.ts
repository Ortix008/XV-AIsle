import { connect as netConnect, type Socket } from "node:net";
import { connect as tlsConnect, type ConnectionOptions, type TLSSocket } from "node:tls";
import { COMPANY_EMAIL } from "../company";

type MailSocket = Socket | TLSSocket;

export type MailMessage = {
  to: string;
  cc?: string[];
  replyTo?: string;
  subject: string;
  text: string;
  html?: string;
};

type MailDelivery = (message: MailMessage) => Promise<void>;

const DEFAULT_MAIL_DEADLINE_MS = 10_000;

let deliveryOverride: MailDelivery | null = null;
let captured: MailMessage[] | null = null;
let mailDeadlineMs = DEFAULT_MAIL_DEADLINE_MS;
let mailTlsCaForTest: string | Buffer | undefined;

export function setMailDelivery(delivery: MailDelivery | null) {
  deliveryOverride = delivery;
}

export function startMailCapture() {
  captured = [];
  return captured;
}

export function stopMailCapture() {
  const messages = captured ?? [];
  captured = null;
  return messages;
}

/** Test helper. Pass null to restore the 10 second send deadline. */
export function setMailDeadlineMsForTest(ms: number | null) {
  mailDeadlineMs = ms == null ? DEFAULT_MAIL_DEADLINE_MS : ms;
}

/** Test helper. Production TLS verification stays on the default trust store. */
export function setMailTlsCaForTest(ca: string | Buffer | null) {
  mailTlsCaForTest = ca ?? undefined;
}

/** True when a send failed after the message body began transmitting. */
export function mailDeliveryUncertain(error: unknown) {
  return Boolean(error && typeof error === "object" && "uncertain" in error && (error as { uncertain?: unknown }).uncertain === true);
}

function mailFailure(uncertain: boolean) {
  const error = new Error("Mail was not sent.") as Error & { uncertain: boolean };
  error.uncertain = uncertain;
  return error;
}

/** Logged when background mail fails. The error object can carry an address or a token, so it stays out of the log. */
export function logBackgroundMailError(error: unknown) {
  void error;
  console.error("Mail was not sent.");
}

function smtpHost() {
  return process.env.SMTP_HOST?.trim() ?? "";
}

export function smtpConfigured() {
  return Boolean(smtpHost() && process.env.MAIL_FROM?.trim());
}

function isMailbox(value: string) {
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value);
}

function headerValue(value: string) {
  return value.replace(/[\r\n]/g, " ").trim();
}

function tlsOptions(host: string): ConnectionOptions {
  return {
    host,
    servername: host,
    ...(mailTlsCaForTest ? { ca: mailTlsCaForTest } : {}),
  };
}

class SendDeadline {
  private failed: Error | null = null;
  private readonly listeners = new Set<(error: Error) => void>();
  private readonly timer: NodeJS.Timeout;

  constructor(ms: number) {
    this.timer = setTimeout(() => this.trip(new Error("The mail server timed out.")), ms);
  }

  trip(error: Error) {
    if (this.failed) return;
    this.failed = error;
    for (const listener of this.listeners) listener(error);
    this.listeners.clear();
  }

  subscribe(listener: (error: Error) => void) {
    if (this.failed) {
      listener(this.failed);
      return () => undefined;
    }
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  throwIfFailed() {
    if (this.failed) throw this.failed;
  }

  clear() {
    clearTimeout(this.timer);
    this.listeners.clear();
  }
}

function watchSocket(socket: MailSocket, deadline: SendDeadline) {
  const onGone = () => deadline.trip(new Error("The mail server closed the connection."));
  socket.on("error", onGone);
  socket.on("close", onGone);
  socket.on("end", onGone);
  return () => {
    socket.off("error", onGone);
    socket.off("close", onGone);
    socket.off("end", onGone);
  };
}

class SmtpSession {
  private buffer = "";
  private wait: ((chunk: string) => void) | null = null;
  private failWait: ((error: Error) => void) | null = null;
  private unwatch: (() => void) | null = null;
  private unsubscribe: (() => void) | null = null;
  private readonly onData = (chunk: Buffer) => {
    this.buffer += chunk.toString("utf8");
    this.wake();
  };

  constructor(
    private socket: MailSocket,
    private readonly deadline: SendDeadline,
  ) {
    socket.on("data", this.onData);
    this.unwatch = watchSocket(socket, deadline);
    this.unsubscribe = deadline.subscribe((error) => this.rejectWait(error));
  }

  detach() {
    this.socket.off("data", this.onData);
    this.unwatch?.();
    this.unwatch = null;
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.wait = null;
    this.failWait = null;
  }

  private rejectWait(error: Error) {
    if (this.completeReply()) {
      this.wake();
      return;
    }
    const reject = this.failWait;
    this.wait = null;
    this.failWait = null;
    reject?.(error);
  }

  private wake() {
    if (!this.wait || !this.completeReply()) return;
    const reply = this.takeReply();
    const resolve = this.wait;
    this.wait = null;
    this.failWait = null;
    resolve(reply);
  }

  private completeReply() {
    const ready = this.buffer.split(/\r?\n/).filter((line) => line.length > 0);
    const last = ready[ready.length - 1] ?? "";
    return /^\d{3} /.test(last);
  }

  private takeReply() {
    const reply = this.buffer;
    this.buffer = "";
    return reply;
  }

  read() {
    if (this.completeReply()) return Promise.resolve(this.takeReply());
    this.deadline.throwIfFailed();
    return new Promise<string>((resolve, reject) => {
      this.wait = resolve;
      this.failWait = reject;
    });
  }

  async command(line: string, ok: string) {
    this.socket.write(`${line}\r\n`);
    const reply = await this.read();
    if (!reply.startsWith(ok)) throw new Error("The mail server refused the message.");
    return reply;
  }
}

function openSocket(host: string, port: number, secure: boolean, deadline: SendDeadline) {
  return new Promise<MailSocket>((resolve, reject) => {
    const socket = secure ? tlsConnect({ ...tlsOptions(host), port }) : netConnect({ host, port });
    let settled = false;
    const finish = (error: Error | null, opened?: MailSocket) => {
      if (settled) return;
      settled = true;
      socket.off("error", onError);
      socket.off(secure ? "secureConnect" : "connect", onConnect);
      unsubscribe();
      if (error || !opened) {
        socket.destroy();
        reject(error ?? new Error("The mail server closed the connection."));
        return;
      }
      resolve(opened);
    };
    const onError = (error: Error) => finish(error);
    const onConnect = () => finish(null, socket);
    const unsubscribe = deadline.subscribe((error) => finish(error));
    socket.once("error", onError);
    socket.once(secure ? "secureConnect" : "connect", onConnect);
  });
}

function upgrade(socket: Socket, host: string, deadline: SendDeadline) {
  return new Promise<TLSSocket>((resolve, reject) => {
    const secure = tlsConnect({ socket, ...tlsOptions(host) });
    let settled = false;
    const finish = (error: Error | null, opened?: TLSSocket) => {
      if (settled) return;
      settled = true;
      secure.off("error", onError);
      secure.off("secureConnect", onConnect);
      unsubscribe();
      if (error || !opened) {
        secure.destroy();
        reject(error ?? new Error("The mail server closed the connection."));
        return;
      }
      resolve(opened);
    };
    const onError = (error: Error) => finish(error);
    const onConnect = () => finish(null, secure);
    const unsubscribe = deadline.subscribe((error) => finish(error));
    secure.once("secureConnect", onConnect);
    secure.once("error", onError);
  });
}

async function smtpSend(message: MailMessage, from: string) {
  const host = smtpHost();
  const port = Number(process.env.SMTP_PORT?.trim() || "587");
  const user = process.env.SMTP_USER?.trim() ?? "";
  const pass = process.env.SMTP_PASS ?? "";
  const implicitTls = port === 465;
  const deadline = new SendDeadline(mailDeadlineMs);
  let bodyStarted = false;
  let succeeded = false;
  let socket: MailSocket | null = null;
  let rawSocket: Socket | null = null;
  let session: SmtpSession | null = null;
  const swallow = () => undefined;
  try {
    socket = await openSocket(host, Number.isInteger(port) ? port : 587, implicitTls, deadline);
    socket.on("error", swallow);
    if (!implicitTls) rawSocket = socket as Socket;
    let unwatch = watchSocket(socket, deadline);
    session = new SmtpSession(socket, deadline);
    unwatch();
    const greeting = await session.read();
    if (!greeting.startsWith("220")) throw new Error("The mail server did not greet.");
    await session.command("EHLO xvaisle", "250");
    if (!implicitTls) {
      await session.command("STARTTLS", "220");
      session.detach();
      socket = await upgrade(socket as Socket, host, deadline);
      socket.on("error", swallow);
      unwatch = watchSocket(socket, deadline);
      session = new SmtpSession(socket, deadline);
      unwatch();
      await session.command("EHLO xvaisle", "250");
    }
    if (user) {
      await session.command("AUTH LOGIN", "334");
      await session.command(Buffer.from(user).toString("base64"), "334");
      await session.command(Buffer.from(pass).toString("base64"), "235");
    }
    await session.command(`MAIL FROM:<${from}>`, "250");
    await session.command(`RCPT TO:<${message.to}>`, "250");
    for (const copy of message.cc ?? []) {
      await session.command(`RCPT TO:<${copy}>`, "250");
    }
    await session.command("DATA", "354");
    const boundary = "xvaisle-receipt";
    const content = message.html
      ? [
          `Content-Type: multipart/alternative; boundary="${boundary}"`,
          "",
          `--${boundary}`,
          "Content-Type: text/plain; charset=utf-8",
          "",
          message.text,
          `--${boundary}`,
          "Content-Type: text/html; charset=utf-8",
          "",
          message.html,
          `--${boundary}--`,
        ]
      : ["Content-Type: text/plain; charset=utf-8", "", message.text];
    const copyHeader = (message.cc ?? []).length > 0 ? [`Cc: ${(message.cc ?? []).join(", ")}`] : [];
    const replyHeader = message.replyTo ? [`Reply-To: ${message.replyTo}`] : [];
    const body = [`From: ${from}`, `To: ${message.to}`, ...copyHeader, ...replyHeader, `Subject: ${message.subject}`, ...content]
      .map((line) => (line.startsWith(".") ? `.${line}` : line))
      .join("\r\n");
    bodyStarted = true;
    socket.write(`${body}\r\n.\r\n`);
    const accepted = await session.read();
    if (!accepted.startsWith("250")) throw new Error("The mail server did not accept the message.");
    succeeded = true;
    session.detach();
    deadline.clear();
    socket.write("QUIT\r\n");
    socket.end();
    releaseSocket(socket, rawSocket);
  } catch {
    session?.detach();
    socket?.destroy();
    rawSocket?.destroy();
    throw mailFailure(bodyStarted);
  } finally {
    deadline.clear();
    if (!succeeded) {
      socket?.destroy();
      rawSocket?.destroy();
    }
  }
}

function releaseSocket(socket: MailSocket, rawSocket: Socket | null) {
  const timer = setTimeout(() => {
    if (!socket.destroyed) socket.destroy();
    if (rawSocket && !rawSocket.destroyed) rawSocket.destroy();
  }, 2000);
  timer.unref();
  const clear = () => clearTimeout(timer);
  socket.once("close", clear);
  rawSocket?.once("close", clear);
}

export async function sendMail(input: MailMessage) {
  const copies = (input.cc ?? []).map((value) => headerValue(value)).filter((value) => isMailbox(value));
  const replyTo = input.replyTo ? headerValue(input.replyTo) : COMPANY_EMAIL;
  const message: MailMessage = {
    to: headerValue(input.to),
    ...(copies.length > 0 ? { cc: copies } : {}),
    ...(replyTo && isMailbox(replyTo) ? { replyTo } : {}),
    subject: headerValue(input.subject).slice(0, 200),
    text: input.text.slice(0, 20_000),
    ...(input.html ? { html: input.html.slice(0, 80_000) } : {}),
  };
  captured?.push(message);
  try {
    if (deliveryOverride) {
      await deliveryOverride(message);
      return { sent: true as const };
    }
    const from = headerValue(process.env.MAIL_FROM ?? "");
    if (!smtpConfigured() || !isMailbox(message.to) || !isMailbox(from)) {
      console.info(`Mail not sent (SMTP is not configured): ${message.subject} to ${message.to || "unset"}`);
      return { sent: false as const };
    }
    await smtpSend(message, from);
    return { sent: true as const };
  } catch (error) {
    logBackgroundMailError(error);
    throw mailFailure(mailDeliveryUncertain(error));
  }
}

export async function sendVerificationLink(input: { to: string; link: string }) {
  let result: { sent: boolean };
  try {
    result = await sendMail({
      to: input.to,
      subject: "Confirm your XVAIsle email",
      text: `Confirm this email address for XVAIsle:\n${input.link}\n`,
    });
  } catch {
    result = { sent: false };
  }
  if (!result.sent) console.info(`Verification link (mail was not sent): ${input.link}`);
  return result;
}
