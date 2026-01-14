"use client";

import { useEffect } from "react";

export default function DressingRoomEmbed({ url }: { url: string }) {
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://wow.zamimg.com/widgets/power.js";
    script.async = true;
    document.body.appendChild(script);

    return () => {
      document.body.removeChild(script);
    };
  }, []);

  return (
    <div className="my-6">
      <a href={url}  className="wh-dressingroom block text-yellow-400 underline">
        View Dressing Room
      </a>
    </div>
  );
}
