import { BookmarkCheck, FileWarning } from "lucide-react";
import type { ArchiveRecord } from "../model/types";
import { stoneLabels } from "../model/rules";
import type { StoneId } from "@/shared/types";

export function MembraneArchive({
  records,
  fresh,
}: {
  records: ArchiveRecord[];
  fresh: number;
}) {
  return (
    <section className="archive membrane-archive" aria-label="浮膜运行档案">
      <div className="section-heading">
        <h2>
          <BookmarkCheck size={16} /> 运行档案
        </h2>
        <span>{records.filter((r) => r.accepted).length} 份收录</span>
      </div>
      {records.length === 0 ? (
        <p>尚无正式运行记录</p>
      ) : (
        <ul>
          {records.map((record) => (
            <li key={record.file} className={record.accepted ? "" : "rejected"}>
              {record.accepted ? (
                <BookmarkCheck size={14} />
              ) : (
                <FileWarning size={14} />
              )}
              <strong>{record.file}</strong>
              <span>
                实际落脚{" "}
                {record.footings
                  .map((f) => stoneLabels[f.stone as StoneId])
                  .join("→")}{" "}
                · 触发{" "}
                {record.triggers.map((t) => Math.round(t.at)).join(" / ")}
              </span>
            </li>
          ))}
        </ul>
      )}
      {fresh > 0 && <p className="fresh">本会话已执行 {fresh} 次正式运行</p>}
    </section>
  );
}
