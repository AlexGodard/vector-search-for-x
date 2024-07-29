import React from "react";

export const AnchorNoPropagation = ({
  href,
  children,
  className = "",
  target = "_blank",
  ...props
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  target?: string;
}) => {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.stopPropagation();
  };

  return (
    <a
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
