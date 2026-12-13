import { createContext, useContext, useEffect, useState } from 'react';

export const ThemeContext = createContext({
  theme: 'ivory',
  setTheme: () => {},
  cycleTheme: () => {},
});

const THEME_ORDER = ['ivory', 'candlelight', 'midnight'];

export const ThemeProvider = ({ children }) => {
  const [theme, setThemeState] = useState(() => {
    try {
      const saved = localStorage.getItem('pt_theme');
      return THEME_ORDER.includes(saved) ? saved : 'ivory';
    } catch {
      return 'ivory';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('theme-candlelight', 'theme-midnight');
    if (theme === 'candlelight') {
      root.classList.add('theme-candlelight');
    } else if (theme === 'midnight') {
      root.classList.add('theme-midnight');
    }
    try {
      localStorage.setItem('pt_theme', theme);
    } catch { /* ignore storage errors */ }
  }, [theme]);

  const setTheme = (next) => {
    if (THEME_ORDER.includes(next)) {
      setThemeState(next);
    }
  };

  const cycleTheme = () => {
    setThemeState((prev) => {
      const idx = THEME_ORDER.indexOf(prev);
      return THEME_ORDER[(idx + 1) % THEME_ORDER.length];
    });
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme, cycleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => useContext(ThemeContext);
export default ThemeContext;
