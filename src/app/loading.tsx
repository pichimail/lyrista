import { BrandLoader } from "@/components/brand-loader";

export default function Loading() {
  return (
    <div className="bg-crimson-tex grid min-h-[70svh] place-items-center">
      <BrandLoader />
    </div>
  );
}
