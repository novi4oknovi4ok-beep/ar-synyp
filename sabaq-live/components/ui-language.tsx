'use client';
import {createContext,useContext,useEffect,useState} from 'react';
import {translations} from '../lib/ui-translations';
const Context=createContext({language:'kk',setLanguage:(_value:string)=>{}});
export function LanguageProvider({children}:{children:React.ReactNode}){const [language,setLanguage]=useState('kk');useEffect(()=>{try{setLanguage(localStorage.getItem('sabaq-ui-language')==='ru'?'ru':'kk');}catch{}},[]);useEffect(()=>{document.documentElement.lang=language;},[language]);return <Context.Provider value={{language,setLanguage:value=>{setLanguage(value);try{localStorage.setItem('sabaq-ui-language',value);}catch{}}}}>{children}<LanguageSwitch/></Context.Provider>}
function LanguageSwitch(){const {language,setLanguage}=useContext(Context);return <div className="ui-language" role="group" aria-label="Тіл / Язык">{['kk','ru'].map(value=><button key={value} type="button" aria-pressed={language===value} onClick={()=>setLanguage(value)}>{value==='kk'?'ҚАЗ':'РУС'}</button>)}</div>}
export function UIText({text}:{text:unknown}){const {language}=useContext(Context);return <>{typeof text==='string'&&language==='ru'?(translations[text.trim()]||text):text as React.ReactNode}</>}
