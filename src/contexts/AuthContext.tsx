import React,{createContext,useContext,useEffect,useState} from 'react';
import {api} from '../utils/api';
import {setWorkspaceNamespace} from '../utils/localStore';
export interface LocalUserProfile {uid:string;username:string;displayName:string;email?:string;photoURL?:string;role:'member'|'operator';createdAt:number;isGuest?:boolean}
interface AuthContextValue{
 user:LocalUserProfile|null;profile:{displayName:string;role:'member'|'operator';photoURL?:string;email?:string}|null;authReady:boolean;authBusy:boolean;authError:string|null;isLocked:boolean;isAdmin:boolean;showAuth:boolean;
 ensureGuest:()=>Promise<LocalUserProfile>;resetPassword:(username:string,recoveryCode:string,newPasskey:string)=>Promise<void>;
 registerUser:(username:string,passkey:string,displayName:string,ownerToken?:string)=>Promise<void>;
 loginUser:(username:string,passkey:string)=>Promise<void>;openSignIn:()=>Promise<void>;closeSignIn:()=>void;signOutUser:()=>Promise<void>;lockSession:()=>void;unlockSession:(passkey:string)=>Promise<boolean>;clearAuthError:()=>void;
}
const AuthContext=createContext<AuthContextValue|null>(null);
let guestPending:Promise<LocalUserProfile>|null=null;
const guestSession=()=>{if(!guestPending)guestPending=api('/api/auth/guest',{}).then(d=>d.user as LocalUserProfile).finally(()=>{guestPending=null});return guestPending;};
export const AuthProvider:React.FC<{children:React.ReactNode}>=({children})=>{
 const [user,setUser]=useState<LocalUserProfile|null>(null),[authReady,setReady]=useState(false),[authBusy,setBusy]=useState(false),[authError,setError]=useState<string|null>(null),[showAuth,setShowAuth]=useState(false);
 const [lockedUsername,setLockedUsername]=useState<string|null>(null);
 const accept=(u:LocalUserProfile|null)=>{setWorkspaceNamespace(u?.uid||'guest');setUser(u);setShowAuth(false);};
 useEffect(()=>{let mounted=true;api('/api/auth/me').then(async d=>d.user||await guestSession()).then(u=>{if(mounted)accept(u)}).catch(e=>{if(mounted)setError(e.message)}).finally(()=>{if(mounted)setReady(true)});return()=>{mounted=false}},[]);
 const ensureGuest=async()=>{if(user)return user;const u=await guestSession();accept(u);return u};
 const authenticate=async(mode:string,username:string,passkey:string,displayName='',ownerToken='')=>{setBusy(true);setError(null);try{if(guestPending)await guestPending.catch(()=>{});const d=await api('/api/auth/'+mode,{username,passkey,displayName,ownerToken});accept(d.user);setLockedUsername(null);}catch(e:any){setError(e.message);throw e;}finally{setBusy(false);}};
 const signOutUser=async()=>{try{await api('/api/auth/logout',{});accept(null);setLockedUsername(null);accept(await guestSession());}catch(e:any){setError(e.message);}};
 const lockSession=()=>{if(!user||user.isGuest)return;const username=user.username;void api('/api/auth/logout',{}).then(()=>{setLockedUsername(username);accept(null)}).catch(e=>setError(e.message));};
 const unlockSession=async(passkey:string)=>{if(!lockedUsername)return false;try{await authenticate('login',lockedUsername,passkey);return true}catch{return false}};
 const resetPassword=async(username:string,recoveryCode:string,newPasskey:string)=>{const d=await api('/api/auth/reset',{username,recoveryCode,passkey:newPasskey});setLockedUsername(null);accept(d.user);};
 return <AuthContext.Provider value={{user,profile:user,ensureGuest,resetPassword,authReady,authBusy,authError,isLocked:!!lockedUsername,isAdmin:user?.role==='operator',showAuth,registerUser:(u,p,n,t)=>authenticate('register',u,p,n,t),loginUser:(u,p)=>authenticate('login',u,p),openSignIn:async()=>setShowAuth(true),closeSignIn:()=>setShowAuth(false),signOutUser,lockSession,unlockSession,clearAuthError:()=>setError(null)}}>{children}</AuthContext.Provider>;
};
export function useAuth(){const ctx=useContext(AuthContext);if(!ctx)throw new Error('Auth provider missing');return ctx;}
