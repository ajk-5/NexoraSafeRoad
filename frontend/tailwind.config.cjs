module.exports = {
    content: ["./src/landing/Landing.tsx", "./src/components/BrandLogo.tsx"],
    theme: {
        extend: {
            fontFamily: {
                sans: ['Inter Variable', 'sans-serif'],
                heading: ['Plus Jakarta Sans Variable', 'sans-serif'],
            },
            colors: {
                nexora: {
                    50: '#eef6ff',
                    100: '#d9ecff',
                    200: '#bce0ff',
                    300: '#8ecdff',
                    400: '#38bdf8',
                    500: '#0088ff',
                    600: '#0066ff',
                    700: '#0052cc',
                    800: '#063f9e',
                    900: '#0b1c3d',
                    navy: '#060d1f',
                    cardDark: '#0b1528'
                }
            },
            animation: {
                'pulse-glow': 'pulseGlow 3s infinite',
                'float': 'float 4s ease-in-out infinite',
            },
            keyframes: {
                pulseGlow: {
                    '0%, 100%': { opacity: '0.4', transform: 'scale(1)' },
                    '50%': { opacity: '0.8', transform: 'scale(1.03)' },
                },
                float: {
                    '0%, 100%': { transform: 'translateY(0px)' },
                    '50%': { transform: 'translateY(-6px)' },
                }
            }
        }
    }
};
