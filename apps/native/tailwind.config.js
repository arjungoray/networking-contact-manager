/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        ink: "#112033",
        surface: "#F5EFE4",
        sand: "#E9DDC8",
        cream: "#FFF9F2",
        mint: "#D8F0E7",
        teal: "#0F6B62",
        coral: "#E27D60",
        sky: "#DBECF9",
        line: "#D8D1C4"
      },
      fontFamily: {
        body: ["Regular"],
        medium: ["Medium"],
        semibold: ["SemiBold"],
        display: ["MSemiBold"],
        montserrat: ["MRegular"],
        montserratMedium: ["MMedium"]
      },
      boxShadow: {
        card: "0px 18px 40px rgba(17, 32, 51, 0.10)"
      }
    }
  },
  plugins: []
};
