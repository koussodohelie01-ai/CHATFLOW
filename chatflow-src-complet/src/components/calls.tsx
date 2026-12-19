// Version mobile (APK) : les appels seront ajoutés avec la version native.
import { createContext, useContext } from 'react';

type Ctx = {
  supported: boolean;
  startCall: (
    peer: { id: string; name: string },
    conversationId: string,
    video: boolean
  ) => void;
};

const CallContext = createContext<Ctx>({ supported: false, startCall: () => {} });

export const useCall = () => useContext(CallContext);

export function CallProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
