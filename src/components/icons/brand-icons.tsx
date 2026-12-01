/**
 * Brand marks Lucide does not ship. Simplified single-colour glyphs (currentColor),
 * used only to link to the school's own pages on these services.
 */
type Props = { className?: string; label?: string };

const svg = (path: React.ReactNode, { className = "h-5 w-5", label }: Props) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    {path}
  </svg>
);

export const FacebookIcon = (p: Props) =>
  svg(<path d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z" />, p);

export const YoutubeIcon = (p: Props) =>
  svg(<path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />, p);

export const LineIcon = (p: Props) =>
  svg(<path d="M12 2.5C5.9 2.5 1 6.5 1 11.4c0 4.4 3.9 8.1 9.2 8.8.4.1.9.3 1 .6.1.3.1.7 0 1l-.2 1c0 .3-.2 1.1 1 .6s6.4-3.8 8.7-6.5c1.6-1.8 2.3-3.5 2.3-5.5C23 6.5 18.1 2.5 12 2.5zM7.6 14H5.4a.6.6 0 0 1-.6-.6V9a.6.6 0 1 1 1.2 0v3.8h1.6a.6.6 0 1 1 0 1.2zm2.3-.6a.6.6 0 1 1-1.2 0V9a.6.6 0 1 1 1.2 0v4.4zm5.3 0a.6.6 0 0 1-1.1.4l-2.2-3v2.6a.6.6 0 1 1-1.2 0V9a.6.6 0 0 1 1.1-.4l2.2 3V9a.6.6 0 1 1 1.2 0v4.4zm3.6-2.8a.6.6 0 1 1 0 1.2H17v1h1.8a.6.6 0 1 1 0 1.2h-2.4a.6.6 0 0 1-.6-.6V9c0-.3.3-.6.6-.6h2.4a.6.6 0 1 1 0 1.2H17v1h1.8z" />, p);
