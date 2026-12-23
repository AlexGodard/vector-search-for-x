import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const ToasterReact = ({ ...props }: ToasterProps) => {
  return <Sonner theme={props.theme} {...props} />;
};

export { ToasterReact };
