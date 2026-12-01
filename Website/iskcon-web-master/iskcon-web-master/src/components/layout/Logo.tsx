import styles from "./Logo.module.css";

export function Logo({ name, className = "" }: { name: string; className?: string }) {
  return <span className={`${styles.logo} ${className}`}>{name}</span>;
}
