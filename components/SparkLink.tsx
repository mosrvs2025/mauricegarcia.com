"use client";
import Link from "next/link";
import type { ComponentProps } from "react";
import { saveSpark } from "@/lib/spark";

/** A link to /connect that starts the visitor's message for them. Without JavaScript it is an ordinary link. */
export function SparkLink({ spark, ...rest }: { spark: string } & Omit<ComponentProps<typeof Link>, "href" | "onClick">) {
  return <Link {...rest} href="/connect" onClick={() => saveSpark(spark)} />;
}
