import { createContext, createElement, useContext, useEffect, type ReactNode } from "react";
import { ID_TRANSLATIONS, type SkemaTranslations } from "../locales/id";

export type SkemaLanguage = "id";
export type { SkemaTranslations };

export interface LanguageContextValue {
  readonly language: "id";
  readonly t: SkemaTranslations;
}

const STATIC_ID_CONTEXT: LanguageContextValue = {
  language: "id",
  t: ID_TRANSLATIONS,
};

const LanguageContext = createContext<LanguageContextValue>(STATIC_ID_CONTEXT);

export function LanguageProvider({ children }: { readonly children: ReactNode }) {
  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = "id";
    }
  }, []);

  return createElement(LanguageContext.Provider, { value: STATIC_ID_CONTEXT }, children);
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
