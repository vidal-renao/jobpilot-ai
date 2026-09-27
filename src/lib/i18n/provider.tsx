"use client";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { translator, type Locale } from "./core";
const LocaleContext=createContext<Locale>("es");
export function I18nProvider({locale,children}:{locale:Locale;children:ReactNode}) {return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;}
export function useLocale(){return useContext(LocaleContext);}
export function useI18n(){const locale=useLocale();return useMemo(()=>translator(locale),[locale]);}
