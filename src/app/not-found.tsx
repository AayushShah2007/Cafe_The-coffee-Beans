import Image from 'next/image';
import {Button} from '@astryxdesign/core/Button';

export default function NotFound() {
  return (
    <main className="nf-page" id="main">
      <div className="nf-card">
        <Image src="/logo-mark.svg" alt="The Coffee Bean" width={56} height={56} />
        <span className="nf-code">404 · Page not found</span>
        <h1>This table isn&apos;t on the floor plan.</h1>
        <p>
          The page you tried to open does not exist, or your role does not have access to it. Public pages are open to everyone; staff workspaces need a valid employee sign-in.
        </p>
        <div className="nf-actions">
          <Button label="Back to the website" href="/" variant="primary" />
          <Button label="Staff sign in" href="/staff/login" variant="secondary" />
        </div>
      </div>
    </main>
  );
}
