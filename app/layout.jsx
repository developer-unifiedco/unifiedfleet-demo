import "@fontsource-variable/manrope/index.css";
import "./globals.css";
import "./admin.css";

export const metadata = {
  icons: { icon: "/icon.svg" },
  title: "UnifiedFleet | Fleet overview",
  description: "Van sales and distribution workspace",
};
export default function RootLayout({ children }) {
  return (
    <html lang="en-IN" data-theme="default">
      <body>{children}</body>
    </html>
  );
}
