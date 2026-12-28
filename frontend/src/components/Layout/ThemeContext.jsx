import React, { useContext, useState } from 'react';
import { ThemeContext } from '../../context';

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

export const ThemeProvider = ({ children }) => {
  const [themeConfig, setThemeConfig] = useState({});

  const toggleTheme = (config) => {
    setThemeConfig(config);
  };

  return (
    <ThemeContext.Provider
      value={{
        toggleTheme,
        themeConfig,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};
