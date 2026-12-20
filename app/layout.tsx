import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title:'ანგარიში · ბიზნესის ფინანსები',description:'ქართული სავაჭრო კომპანიების მარაგებისა და ფინანსური აღრიცხვის სისტემა',icons:{icon:'/favicon.svg'}};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="ka"><body>{children}</body></html>}
