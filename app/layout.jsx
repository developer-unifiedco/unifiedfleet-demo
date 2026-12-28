import "@fontsource-variable/manrope/index.css";
import "./globals.css";
import "./admin.css";
import "./command.css";

export const metadata = {
  icons: { icon: "/icon.svg" },
  title: "UnifiedFleet | Fleet overview",
  description: "Van sales and distribution workspace",
};
export const viewport = { themeColor: "#0b0c0e" };

export default function RootLayout({ children }) {
  return (
    <html lang="en-IN" data-theme="default">
      <body>{children}</body>
    </html>
  );
}
