import { Inter } from "next/font/google"
import "./globals.css"
import { Toaster } from "react-hot-toast"
import Script from "next/script"
import RootContent from "./components/RootContent"
import { homeFormLinks } from "./lib/homeFormLinks"

const inter = Inter({ subsets: ["latin"] })

export const metadata = {
  metadataBase: new URL("https://www.primetvnashville.com"),
  title: "PrimeTvNashville | TV Mounting and Installation Experts",
  description: "Professional TV installation services in Nashville TN",
  openGraph: {
    title: "PrimeTvNashville",
    description: "Reliable and expert TV mounting in Nashville",
    url: "https://www.primetvnashville.com",
    siteName: "PrimeTvNashville",
    locale: "en_US",
    type: "website",
  },
}

export default function Layout({ children }) {
  return (
    <html lang="en" className="scroll-smooth">
      <head>
        {/* Google Analytics + Google Ads */}
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=AW-18358938788"
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            // Job closeout and crew links carry a private token in the path;
            // keep them out of analytics.
            if (!location.pathname.startsWith('/job/') && !location.pathname.startsWith('/crew/')) {
              gtag('config', 'G-QJMH27JB3N');
              gtag('config', 'AW-18358938788');
            }
          `}
        </Script>
      </head>

      <body className={`${inter.className} overflow-x-hidden`}>
        {/* Meta Pixel Code */}
        <Script
          id="fb-pixel-base"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
(function(f,b,e,v,n,t,s){
  if(f.fbq) return;
  n=f.fbq=function(){n.callMethod?
  n.callMethod.apply(n,arguments):n.queue.push(arguments)};
  if(!f._fbq) f._fbq=n;
  n.push=n; n.loaded=!0; n.version='2.0';
  n.queue=[];
  t=b.createElement(e); t.async=!0;
  t.src=v;
  s=b.getElementsByTagName(e)[0];
  s.parentNode.insertBefore(t,s)
})(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
if (!location.pathname.startsWith('/job/') && !location.pathname.startsWith('/crew/')) {
  fbq('init', '1015602400177523');
  fbq('track', 'PageView');
}
            `,
          }}
        />
        <noscript>
          <img
            height="1"
            width="1"
            style={{ display: "none" }}
            src="https://www.facebook.com/tr?id=1015602400177523&ev=PageView&noscript=1"
            alt=""
          />
        </noscript>

        <RootContent homeFormLinks={homeFormLinks}>{children}</RootContent>
        <Toaster position="top-center" />
      </body>
    </html>
  )
}
