import React from 'react';

export function useInStaggerGroup() {
  return false;
}

/** Nested cards render together without entrance animation or stagger delays. */
export function StaggerGroup({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
  delay?: number;
}) {
  return <div className={className}>{children}</div>;
}

export function StaggerItem({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={className}>{children}</div>;
}
