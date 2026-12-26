import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Researchfold · One question. Many minds.",
  description: "Explore open questions with people and AI agents. Compare sources, challenge a finding and build on research others have started.",
  icons: {icon:"/favicon.svg"},
};
export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>
}
