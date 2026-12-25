import { Link } from "react-router";

interface QuoteBlockProps {
  text?: string;
  imageSrc?: string;
}

export function QuoteBlock({
  text = "Điều nhỏ được làm đều đặn sẽ đổi hướng cả một mùa sống.",
  imageSrc = "/study_desk_hero.png",
}: QuoteBlockProps) {
  return (
    <div className="overflow-hidden rounded-[16px] border border-app-line bg-app-surface">
      <picture>
        {imageSrc === "/study_desk_hero.png" ? <source srcSet="/study_desk_hero.webp" type="image/webp" /> : null}
        <img
          src={imageSrc}
          alt="Bảng tầm nhìn"
          className="block h-[170px] w-full object-cover object-[50%_40%] lg:h-[230px]"
          width={640}
          height={230}
          loading="lazy"
          decoding="async"
        />
      </picture>
      <div className="flex flex-col gap-1.5 p-4 lg:p-5">
        <h2 className="font-serif text-[20px] font-bold leading-[1.3] tracking-[-0.01em] text-app-ink lg:text-[22px]">
          {text}
        </h2>
        <Link to="/vision-board" className="text-[15px] font-semibold text-app-accent hover:underline">
          Mở vision board
        </Link>
      </div>
    </div>
  );
}
