"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ImageIcon, Video } from "lucide-react";
import { cn } from "@/lib/utils";

interface PostMediaPreviewProps {
  title: string;
  coverImageUrl?: string | null;
  videoUrl?: string | null;
  isVideo?: boolean;
  fit?: "natural" | "contain";
  sizes: string;
  priority?: boolean;
  className?: string;
}

export function PostMediaPreview(props: PostMediaPreviewProps) {
  return (
    <MediaPreview key={`${props.coverImageUrl}:${props.videoUrl}`} {...props} />
  );
}

function MediaPreview({
  title,
  coverImageUrl,
  videoUrl,
  isVideo = false,
  fit = "natural",
  sizes,
  priority = false,
  className,
}: PostMediaPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [nearViewport, setNearViewport] = useState(priority);
  const [coverFailed, setCoverFailed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [aspectRatio, setAspectRatio] = useState(isVideo ? 16 / 9 : 3 / 4);
  const showVideo = isVideo && Boolean(videoUrl) && !videoFailed;
  const showImage = Boolean(coverImageUrl) && !coverFailed;
  const contain = fit === "contain";

  useEffect(() => {
    if (!showVideo || nearViewport) return;
    const container = containerRef.current;
    if (!container) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setNearViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: "300px" }
    );
    observer.observe(container);
    return () => observer.disconnect();
  }, [nearViewport, showVideo]);

  const updateAspectRatio = (width: number, height: number) => {
    if (width > 0 && height > 0) {
      // Keep extreme panoramas and very tall images usable without cropping them.
      setAspectRatio(Math.min(2, Math.max(1 / 2, width / height)));
    }
  };

  return (
    <div
      ref={containerRef}
      className={cn(
        "bg-muted relative w-full overflow-hidden",
        contain && "h-full",
        className
      )}
      style={contain ? undefined : { aspectRatio }}
    >
      {showVideo ? (
        <>
          <video
            src={nearViewport ? videoUrl! : undefined}
            muted
            playsInline
            preload="metadata"
            aria-label={title}
            className={cn(
              "pointer-events-none absolute inset-0 size-full object-contain",
              !videoReady && "opacity-0"
            )}
            onLoadedMetadata={(event) => {
              const video = event.currentTarget;
              updateAspectRatio(video.videoWidth, video.videoHeight);
              if (video.duration > 0)
                video.currentTime = Math.min(0.1, video.duration / 2);
            }}
            onLoadedData={() => setVideoReady(true)}
            onSeeked={() => setVideoReady(true)}
            onError={() => setVideoFailed(true)}
          />
          {!videoReady && (
            <div className="text-muted-foreground absolute inset-0 flex items-center justify-center">
              <Video className="size-8" aria-hidden="true" />
            </div>
          )}
        </>
      ) : showImage ? (
        <Image
          src={coverImageUrl!}
          alt={title}
          fill
          priority={priority}
          sizes={sizes}
          className="object-contain"
          onLoad={(event) =>
            updateAspectRatio(
              event.currentTarget.naturalWidth,
              event.currentTarget.naturalHeight
            )
          }
          onError={() => setCoverFailed(true)}
        />
      ) : (
        <div
          className="text-muted-foreground absolute inset-0 flex items-center justify-center"
          role="img"
          aria-label={title}
        >
          {isVideo ? (
            <Video className="size-10" aria-hidden="true" />
          ) : (
            <ImageIcon className="size-10" aria-hidden="true" />
          )}
        </div>
      )}
    </div>
  );
}
