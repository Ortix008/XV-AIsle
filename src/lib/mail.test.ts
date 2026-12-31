import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { createServer, type AddressInfo, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { TLSSocket } from "node:tls";
import { COMPANY_EMAIL } from "./company";

type FakeMode = "ok" | "stall-greeting" | "stall-data" | "drop-dialogue" | "drop-data" | "accept-and-close" | "late-error";

function makeCert() {
  const dir = mkdtempSync(join(tmpdir(), "xvaisle-mail-"));
  const key = join(dir, "key.pem");
  const cert = join(dir, "cert.pem");
  execFileSync("openssl", [
    "req",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-keyout",
    key,
    "-out",
    cert,
    "-days",
    "1",
    "-nodes",
    "-subj",
    "/CN=127.0.0.1",
    "-addext",
    "subjectAltName=IP:127.0.0.1",
  ], { stdio: "ignore" });
  return { key: readFileSync(key), cert: readFileSync(cert) };
}

function attachSmtp(socket: Socket, mode: FakeMode, tls: { key: Buffer; cert: Buffer }, bodies: string[]) {
  let active: Socket | TLSSocket = socket;
  let buffer = "";
  let dataMode = false;
  const write = (line: string) => active.write(`${line}\r\n`);
  const onData = (chunk: Buffer) => {
    buffer += chunk.toString("utf8");
    if (dataMode) {
      if (!buffer.includes("\r\n.\r\n")) return;
      bodies.push(buffer);
      dataMode = false;
      buffer = "";
      if (mode === "stall-data") return;
      if (mode === "drop-data") {
        active.destroy();
        return;
      }
      write("250 queued");
      if (mode === "accept-and-close") active.destroy();
      return;
    }
    while (buffer.includes("\r\n")) {
      const index = buffer.indexOf("\r\n");
      const line = buffer.slice(0, index);
      buffer = buffer.slice(index + 2);
      const command = line.toUpperCase();
      if (command.startsWith("EHLO")) {
        write("250-fake");
        write("250 STARTTLS");
        continue;
      }
      if (command === "STARTTLS") {
        write("220 ready");
        active.off("data", onData);
        const secure = new TLSSocket(socket, { isServer: true, key: tls.key, cert: tls.cert });
        active = secure;
        secure.on("data", onData);
        continue;
      }
      if (command.startsWith("MAIL FROM")) {
        if (mode === "drop-dialogue") {
          active.destroy();
          return;
        }
        write("250 ok");
        continue;
      }
      if (command.startsWith("RCPT TO")) {
        write("250 ok");
        continue;
      }
      if (command === "DATA") {
        dataMode = true;
        write("354 go");
        continue;
      }
      if (command === "QUIT") {
        if (mode === "late-error") {
          active.destroy(new Error("late"));
          return;
        }
        write("221 bye");
        active.end();
        return;
      }
      write("250 ok");
    }
  };
  socket.on("data", onData);
  if (mode !== "stall-greeting") write("220 fake smtp");
}

async function withFakeSmtp(
  mode: FakeMode,
  run: (port: number, tls: { key: Buffer; cert: Buffer }, bodies: string[]) => Promise<void>,
) {
  const tls = makeCert();
  const bodies: string[] = [];
  const server = createServer((socket) => attachSmtp(socket, mode, tls, bodies));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  try {
    await run(port, tls, bodies);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
}

test("SMTP send succeeds, times out, and reports uncertain delivery", async () => {
  const mail = await import("./server/mail");
  const previous = {
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    from: process.env.MAIL_FROM,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  };
  mail.setMailDelivery(null);
  mail.setMailDeadlineMsForTest(1500);
  process.env.MAIL_FROM = "orders@example.test";
  process.env.SMTP_HOST = "127.0.0.1";
  delete process.env.SMTP_USER;
  delete process.env.SMTP_PASS;
  const unhandled: unknown[] = [];
  const onUnhandled = (error: unknown) => {
    unhandled.push(error);
  };
  process.on("unhandledRejection", onUnhandled);
  process.on("uncaughtException", onUnhandled);

  async function sendOnce() {
    return mail.sendMail({
      to: "maker@example.test",
      subject: "Deadline test",
      text: "Hello",
    });
  }

  try {
    await withFakeSmtp("ok", async (port, tls, bodies) => {
      process.env.SMTP_PORT = String(port);
      mail.setMailTlsCaForTest(tls.cert);
      const result = await sendOnce();
      assert.equal(result.sent, true);
      assert.equal((bodies[0] ?? "").includes("From: orders@example.test"), true);
      assert.equal((bodies[0] ?? "").includes(`Reply-To: ${COMPANY_EMAIL}`), true);
    });

    await withFakeSmtp("stall-greeting", async (port, tls) => {
      process.env.SMTP_PORT = String(port);
      mail.setMailTlsCaForTest(tls.cert);
      await assert.rejects(sendOnce, (error: unknown) => {
        assert.equal(mail.mailDeliveryUncertain(error), false);
        return true;
      });
    });

    await withFakeSmtp("stall-data", async (port, tls) => {
      process.env.SMTP_PORT = String(port);
      mail.setMailTlsCaForTest(tls.cert);
      await assert.rejects(sendOnce, (error: unknown) => {
        assert.equal(mail.mailDeliveryUncertain(error), true);
        return true;
      });
    });

    await withFakeSmtp("drop-dialogue", async (port, tls) => {
      process.env.SMTP_PORT = String(port);
      mail.setMailTlsCaForTest(tls.cert);
      await assert.rejects(sendOnce, (error: unknown) => {
        assert.equal(mail.mailDeliveryUncertain(error), false);
        return true;
      });
    });

    await withFakeSmtp("drop-data", async (port, tls) => {
      process.env.SMTP_PORT = String(port);
      mail.setMailTlsCaForTest(tls.cert);
      await assert.rejects(sendOnce, (error: unknown) => {
        assert.equal(mail.mailDeliveryUncertain(error), true);
        return true;
      });
    });

    await withFakeSmtp("accept-and-close", async (port, tls) => {
      process.env.SMTP_PORT = String(port);
      mail.setMailTlsCaForTest(tls.cert);
      const result = await sendOnce();
      assert.equal(result.sent, true);
    });

    await withFakeSmtp("late-error", async (port, tls) => {
      process.env.SMTP_PORT = String(port);
      mail.setMailTlsCaForTest(tls.cert);
      const result = await sendOnce();
      assert.equal(result.sent, true);
    });

    await new Promise((resolve) => setTimeout(resolve, 50));
    assert.equal(unhandled.length, 0);
  } finally {
    process.off("unhandledRejection", onUnhandled);
    process.off("uncaughtException", onUnhandled);
    mail.setMailDeadlineMsForTest(null);
    mail.setMailTlsCaForTest(null);
    mail.setMailDelivery(null);
    if (previous.host === undefined) delete process.env.SMTP_HOST;
    else process.env.SMTP_HOST = previous.host;
    if (previous.port === undefined) delete process.env.SMTP_PORT;
    else process.env.SMTP_PORT = previous.port;
    if (previous.from === undefined) delete process.env.MAIL_FROM;
    else process.env.MAIL_FROM = previous.from;
    if (previous.user === undefined) delete process.env.SMTP_USER;
    else process.env.SMTP_USER = previous.user;
    if (previous.pass === undefined) delete process.env.SMTP_PASS;
    else process.env.SMTP_PASS = previous.pass;
  }
});

test("sendMail defaults Reply-To to the company inbox", async () => {
  const mail = await import("./server/mail");
  mail.setMailDelivery(async () => undefined);
  const captured = mail.startMailCapture();
  await mail.sendMail({
    to: "buyer@example.test",
    subject: "Default reply",
    text: "Hello",
  });
  await mail.sendMail({
    to: "supplier@example.test",
    replyTo: COMPANY_EMAIL,
    subject: "Vendor reply",
    text: "Hello",
  });
  assert.equal(captured[0]?.replyTo, COMPANY_EMAIL);
  assert.equal(captured[1]?.replyTo, COMPANY_EMAIL);
  mail.stopMailCapture();
  mail.setMailDelivery(null);
});
