"use client";
import {
  createContext,
  useContext,
  useEffect,
  type Dispatch,
  type SetStateAction,
} from "react";
export type DossierAction = {
  label: string;
  disabled: boolean;
  run: () => void | Promise<void>;
  count?: number;
};
export const DossierActionContext = createContext<
  Dispatch<SetStateAction<DossierAction | null>>
>(() => {});
/** A section supplies the sole primary action to the persistent dossier footer. */
export function useDossierAction(action: DossierAction | null) {
  const set = useContext(DossierActionContext);
  useEffect(() => {
    set(action);
    return () => set(null);
  }, [set, action]);
}
