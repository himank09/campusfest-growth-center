/** Re-mounts on every navigation, so each page's sections fade up quickly instead of popping in. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
