export default function Footer() {
  return (
    <footer className="border-t border-white/[0.08] py-8 mt-16 text-center text-xs text-slate-400 no-print">
      <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
        <p className="font-semibold text-slate-300">© {new Date().getFullYear()} Tetrix Cinemas. All rights reserved.</p>
        <p>Instant M-Tickets • Live Seat Selection • Secure Checkout</p>
      </div>
    </footer>
  );
}
