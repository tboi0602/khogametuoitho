import styles from "../game.module.css";

export function Binoculars({ zoom }: { zoom: number }) {
  return (
    <div className={styles.binoculars}>
      <span>{zoom}×</span>
    </div>
  );
}
