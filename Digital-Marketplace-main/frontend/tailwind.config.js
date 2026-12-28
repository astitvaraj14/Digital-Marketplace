/** @type {import('tailwindcss').Config} */
const c = {50:'#eef7ff',100:'#d9ecff',200:'#bcdfff',300:'#8ecbff',400:'#4fadff',500:'#1f95ff',600:'#2563eb',700:'#1746d1',800:'#0b5299',900:'#0e457d',950:'#0a2a4f'};
export default {
  content: ["./index.html","./src/**/*.{js,ts,jsx,tsx}"],
  theme: { extend: {
    colors: { indigo:c, brand:c, sun:'#ffc21a', ink:'#1b2a4e' },
    fontFamily: { display:['"Red Hat Display"','sans-serif'] },
  } },
  plugins: [],
};
