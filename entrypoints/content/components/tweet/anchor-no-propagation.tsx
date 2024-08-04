import React from "react";

export const AnchorNoPropagation = ({
  href,
  children,
  className = "",
  target = "_blank",
  style = {},
  ...props
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  target?: string;
  style?: React.CSSProperties;
}) => {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.stopPropagation();
  };

  return (
    <a
      style={style}
      href={href}
      className={className}
      target={target}
      onClick={handleClick}
      {...props}
    >
      {children}
    </a>
  );
};
