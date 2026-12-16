import { useSession } from "../api/auth";
import styles from "./LocalModeTag.module.css";

/** AUTH-13: so local mode is never mistaken for the shared app. Nothing outside local mode. */
export function LocalModeTag() {
  const { mode } = useSession();
  if (mode !== "local") return null;
  return <span className={styles.tag}>Local mode</span>;
}
