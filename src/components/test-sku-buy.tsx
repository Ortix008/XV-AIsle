"use client";

import { useState, type FormEvent } from "react";
import { isStripeCheckoutUrl } from "@/lib/checkout-url";
import { floridaCountyLabel, floridaDifferingCounties } from "@/lib/florida-tax";
import { TEST_SKU_ID } from "@/lib/test-sku";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const CHECKOUT_FAILED = "Checkout didn't open. Take a quick look at the form and try again.";

export function readCheckoutReply(status: number, body: string): { url: string } | { error: string } {
  let data: { url?: string; error?: string } | null = null;
  try {
    data = JSON.parse(body) as { url?: string; error?: string };
  } catch {
    data = null;
  }
  if (status >= 200 && status < 300 && data?.url && isStripeCheckoutUrl(data.url)) return { url: data.url };
  if (typeof data?.error === "string" && data.error.trim()) return { error: data.error };
  const text = body.trim();
  if (text && !text.startsWith("<") && !text.startsWith("{")) return { error: text };
  return { error: CHECKOUT_FAILED };
}

export function TestSkuCountyField({
  postal,
  county,
  onCounty,
}: {
  postal: string;
  county: string;
  onCounty: (value: string) => void;
}) {
  const choices = floridaDifferingCounties(postal);
  if (choices.length < 2) return null;
  return (
    <label className="product-field">
      County
      <select
        className="h-12 w-full border bg-background px-3 text-base outline-none focus-visible:border-transparent focus-visible:shadow-[var(--glow)]"
        value={county}
        onChange={(event) => onCounty(event.target.value)}
        required
      >
        <option value="">County</option>
        {choices.map((item) => (
          <option key={item} value={item}>
            {floridaCountyLabel(item)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function TestSkuBuy({ token }: { token: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [line1, setLine1] = useState("");
  const [city, setCity] = useState("");
  const [region, setRegion] = useState("");
  const [postal, setPostal] = useState("");
  const [county, setCounty] = useState("");

  async function checkout(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/store/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: TEST_SKU_ID,
          token,
          qty: 1,
          name,
          email,
          line1,
          city,
          region,
          postal,
          country: "US",
          county,
        }),
      });
      const reply = readCheckoutReply(response.status, await response.text());
      if ("url" in reply) {
        window.location.assign(reply.url);
        return;
      }
      setError(reply.error);
      setPending(false);
    } catch {
      setError(CHECKOUT_FAILED);
      setPending(false);
    }
  }

  return (
    <form className="product-checkout" onSubmit={(event) => void checkout(event)}>
      <div className="product-details">
        <div className="product-fields">
          <label className="product-field">
            Name
            <Input className="h-12" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required />
          </label>
          <label className="product-field">
            Email
            <Input className="h-12" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
          </label>
          <label className="product-field">
            Street
            <Input className="h-12" value={line1} onChange={(event) => setLine1(event.target.value)} autoComplete="address-line1" required />
          </label>
          <label className="product-field">
            City
            <Input className="h-12" value={city} onChange={(event) => setCity(event.target.value)} autoComplete="address-level2" required />
          </label>
          <label className="product-field">
            State
            <Input className="h-12" value={region} onChange={(event) => setRegion(event.target.value)} autoComplete="address-level1" required />
          </label>
          <label className="product-field">
            Postal code
            <Input className="h-12" value={postal} onChange={(event) => setPostal(event.target.value)} autoComplete="postal-code" required />
          </label>
          <TestSkuCountyField postal={postal} county={county} onCounty={setCounty} />
        </div>
        {error ? (
          <p className="text-base text-late" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" className="product-pay" disabled={pending}>
          {pending ? "Opening checkout…" : "Buy"}
        </Button>
      </div>
    </form>
  );
}
