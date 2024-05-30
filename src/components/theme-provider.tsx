import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useStorage } from "@plasmohq/storage/hook";
import { storage } from "~storage";

type Theme = "rgb(0, 0, 0)" | "rgb(21, 32, 43)" | "rgb(255, 255, 255)";

interface ThemeProviderProps {
  children: React.ReactNode;
  defaultTheme?: Theme;
  storageKey?: string;
}

interface ThemeProviderState {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

const initialState: ThemeProviderState = {
  theme: "rgb(255, 255, 255)",
  setTheme: () => null,
};

const ThemeProviderContext = createContext<ThemeProviderState>(initialState);

export function ThemeProvider({
  children,
  storageKey = "vite-ui-background-color",
  ...props
}: ThemeProviderProps) {
  const [theme, setTheme] = useStorage({
    key: storageKey,
    instance: storage,
  });
  const [checkDOMUpdate, setCheckDOMUpdate] = useState(false);

  useEffect(() => {
    if (theme) {
      const root = document.documentElement;

      root.classList.remove("light", "dark", "dim");

      if (theme === "rgb(0, 0, 0)") {
        root.classList.add("dark");
      } else if (theme === "rgb(21, 32, 43)") {
        root.classList.add("dim");
      } else {
        root.classList.add("light");
      }
      // Force re-check
      setCheckDOMUpdate((prev) => !prev);
    }
  }, [theme]);

  useEffect(() => {
    const isThemeSet =
      document.documentElement.classList.contains("dark") ||
      document.documentElement.classList.contains("light") ||
      document.documentElement.classList.contains("dim");
  }, [checkDOMUpdate]); // Re-evaluate after state change has likely triggered DOM update

  const value = {
    theme: checkDOMUpdate ? theme : undefined,
    setTheme,
  };

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext);

  if (context === undefined)
    throw new Error("useTheme must be used within a ThemeProvider");

  return context;
};
