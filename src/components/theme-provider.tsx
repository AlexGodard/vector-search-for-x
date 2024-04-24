import { createContext, useContext, useEffect } from "react";
import { useStorage } from "@plasmohq/storage/hook";
import { storage } from "~storage";

type Theme = "dark" | "light" | "dim";

type ThemeProviderProps = {
  children: React.ReactNode;
  defaultTheme?: Theme;
  storageKey?: string;
};

type ThemeProviderState = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
};

const initialState: ThemeProviderState = {
  theme: "light",
  setTheme: () => null,
};

const ThemeProviderContext = createContext<ThemeProviderState>(initialState);

export function ThemeProvider({
  children,
  defaultTheme = "light",
  storageKey = "vite-ui-background-color",
  ...props
}: ThemeProviderProps) {
  const [theme, setTheme] = useStorage({
    key: storageKey,
    instance: storage,
  });

  useEffect(() => {
    const root = document.documentElement;

    root.classList.remove("light", "dark", "dim");

    if (theme === "rgb(0, 0, 0)") {
      root.classList.add("dark");
    } else if (theme === "rgb(21, 32, 43)") {
      root.classList.add("dim");
    } else {
      root.classList.add("light");
    }
  }, [theme]);

  const value = {
    theme,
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
