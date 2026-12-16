declare module "*.svg" {
  const Icon: import("react").FC<import("react").SVGProps<SVGSVGElement>>;
  export default Icon;
}
