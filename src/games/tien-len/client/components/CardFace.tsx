import { RANKS, rank, SUITS, type Card } from "../../logic/cards";
import styles from "../table.module.css";

export const cardLabel = (card: Card) => `${RANKS[rank(card)]}${SUITS[card % 4]}`;

export function CardFace({ card }: { card: Card }) {
  return <span className={styles.cardFace} data-red={card % 4 > 1}>
    <span>{RANKS[rank(card)]}<small>{SUITS[card % 4]}</small></span>
    <b>{SUITS[card % 4]}</b>
  </span>;
}
