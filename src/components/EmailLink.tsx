"use client";

import React, { useEffect, useRef, useState } from "react";

// Not in the page or in this public repository as an address: programs that collect them
// read the text and do not press buttons
const NAME = [107, 114, 100, 105, 110, 103, 54, 56];
const HOST = [103, 109, 97, 105, 108, 46, 99, 111, 109];

/** Shows the address, as a link, once a visitor asks for it. */
export function EmailLink({
  className,
  onShow,
}: {
  className: string;
  onShow?: () => void;
}) {
  const [address, setAddress] = useState<string | null>(null);
  const linkRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    // The button had the focus
    if (address) linkRef.current?.focus({ preventScroll: true });
  }, [address]);
  return address ? (
    <a ref={linkRef} href={`mailto:${address}`} className={className}>
      {address}
    </a>
  ) : (
    <button
      type="button"
      onClick={() => {
        setAddress([NAME, HOST].map((part) => String.fromCharCode(...part)).join("@"));
        onShow?.();
      }}
      className={className}
    >
      Show email
    </button>
  );
}
