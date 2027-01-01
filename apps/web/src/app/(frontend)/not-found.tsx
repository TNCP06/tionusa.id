import Link from "next/link";

export default function NotFound() {
  return (
    <main className="wrap not-found-main">
      <div className="panel error-container">
        <div className="error-code">404</div>
        <div className="error-divider" />
        <div className="error-details">
          <h1 className="name error-heading">Page not found</h1>
          <p className="error-copy">
            The page you requested doesn&rsquo;t exist, has been removed, or the coordinate was shifted.
          </p>
          <div className="error-actions">
            <Link href="/" className="btn btn-primary error-btn">
              Back to Homepage
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
