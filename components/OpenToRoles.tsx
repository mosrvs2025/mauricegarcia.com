import Link from "next/link";
import { linkedInUrl } from "@/lib/site";

/**
 * One strip under the hero. It names the roles he will take and how to reach him.
 * There is no public résumé file: the request goes through the contact form.
 */
export function OpenToRoles() {
  const linkedin = linkedInUrl();
  return (
    <section className="open-roles" aria-label="Open to roles">
      <div className="studio-wrap open-roles-inner">
        <div className="open-roles-copy">
          <p className="eyebrow">Open to roles</p>
          <p>Fraud prevention, AML, AI operations, and operations roles in Greater LA / Long Beach or remote.</p>
        </div>
        <p className="open-roles-links">
          {linkedin ? <a href={linkedin} rel="me">LinkedIn <span aria-hidden="true">↗</span></a> : null}
          <Link href="/connect">Request a résumé</Link>
        </p>
      </div>
    </section>
  );
}
