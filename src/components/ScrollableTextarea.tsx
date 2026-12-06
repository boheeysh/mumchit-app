"use client";

// 오른쪽에 항상 보이는 스크롤 표시가 있는 글 상자.
// 휴대폰 브라우저(특히 아이폰)는 글 상자 안 스크롤 막대를 스크롤하는 동안에만 잠깐 보여 주고
// 모양도 바꿀 수 없어서, 막대를 직접 그린다.
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type TextareaHTMLAttributes,
} from "react";

type Scroll = {
  canScroll: boolean;
  thumbTop: number;
  thumbHeight: number;
};

const TRACK_INSET = 10; // 막대 길 위아래 여백(px)
const MIN_THUMB = 44;

type Props = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  /** 상자 높이(px) */
  height: number;
};

const ScrollableTextarea = forwardRef<HTMLTextAreaElement, Props>(
  function ScrollableTextarea(
    { height, className = "", onScroll, onChange, ...rest },
    ref,
  ) {
    const innerRef = useRef<HTMLTextAreaElement>(null);
    useImperativeHandle(ref, () => innerRef.current as HTMLTextAreaElement);
    const [s, setS] = useState<Scroll>({
      canScroll: false,
      thumbTop: 0,
      thumbHeight: 0,
    });

    const measure = () => {
      const el = innerRef.current;
      if (!el) return;
      const { scrollTop, scrollHeight, clientHeight } = el;
      const max = scrollHeight - clientHeight;
      const track = clientHeight - TRACK_INSET * 2;
      if (max <= 1) {
        setS((p) =>
          p.canScroll ? { canScroll: false, thumbTop: 0, thumbHeight: 0 } : p,
        );
        return;
      }
      const thumbHeight = Math.max(
        MIN_THUMB,
        (track * clientHeight) / scrollHeight,
      );
      setS({
        canScroll: true,
        thumbHeight,
        thumbTop: TRACK_INSET + ((track - thumbHeight) * scrollTop) / max,
      });
    };

    // 처음 그릴 때, 상자 크기가 바뀔 때 다시 잰다 (ResizeObserver는 관찰을 시작할 때 한 번 부른다)
    useEffect(() => {
      const el = innerRef.current;
      if (!el) return;
      const ro = new ResizeObserver(() => measure());
      ro.observe(el);
      return () => ro.disconnect();
    }, []);

    // 글이 바뀌면(읽기 결과가 들어오거나 고칠 때) 다음 그림 때 다시 잰다
    useEffect(() => {
      const id = requestAnimationFrame(measure);
      return () => cancelAnimationFrame(id);
    }, [rest.value]);

    return (
      <div className="relative" style={{ height }}>
        <textarea
          ref={innerRef}
          {...rest}
          onScroll={(e) => {
            measure();
            onScroll?.(e);
          }}
          onChange={(e) => {
            onChange?.(e);
            requestAnimationFrame(measure);
          }}
          className={`scrollbar-none block h-full w-full resize-none ${s.canScroll ? "pr-[34px]" : ""} ${className}`}
        />

        {s.canScroll && (
          <>
            {/* 막대 길과 막대 (보기만 하는 표시라 눌러도 아래 글 상자가 받는다) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-[8px] w-[8px] rounded-full bg-[#E4DFD3]"
              style={{ top: TRACK_INSET, bottom: TRACK_INSET }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-[8px] w-[8px] rounded-full bg-[#5B6470]"
              style={{ top: s.thumbTop, height: s.thumbHeight }}
            />
          </>
        )}
      </div>
    );
  },
);

export default ScrollableTextarea;
