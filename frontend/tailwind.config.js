/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        tally: {
          bg: '#F5F5F5',
          content: '#FFFFFF',
          primary: '#1976D2',
          primaryDark: '#0D47A1',
          text: '#222222',
          textMuted: '#555555',
          border: '#D6D6D6',
          borderDark: '#B0B0B0',
          hover: '#EBF3FB',
          headerBg: '#0A3D62',
          topBar: '#0D47A1',
          // Voucher themes
          purchaseBg: '#FDF2F4',
          purchaseBorder: '#F9CFD7',
          purchaseAccent: '#C2185B',
          salesBg: '#F2F9F4',
          salesBorder: '#C8E6C9',
          salesAccent: '#2E7D32',
          paymentBg: '#FFFDF0',
          paymentBorder: '#FFF1B8',
          paymentAccent: '#B78103',
          receiptBg: '#FFFDF0',
          receiptBorder: '#FFF1B8',
          receiptAccent: '#B78103',
          journalBg: '#F8F9FA'
        }
      },
      fontFamily: {
        tally: ['Segoe UI', 'Roboto', 'Arial', 'sans-serif'],
        mono: ['Consolas', 'Courier New', 'monospace']
      }
    },
  },
  plugins: [],
}
