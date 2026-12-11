"use client";
import { useContext,useEffect, useMemo, useState } from "react";
import { asset, clampIndex, rows, str } from "./model";
import {
  Button,
  Empty,
  Pager,
  Progress,
  Source,
  type PlayerProps,
} from "./shared";
import { local, t } from "./copy";
import s from "./detail.module.css";
import { j } from "../journey/copy";
import { VisualArtwork } from "./VisualArtwork";
import { VisualCollectionActions } from "./VisualCollectionActions";
import { visualArtworkMode } from "./visual-collection";
import {useNativeView,NativeViewContext,ClassroomControllerContext} from "./workspace/view-controls";
import {displayFormat} from "./published-media";
export function VisualCards(p: PlayerProps) {
  const {m,d,locale,engine,state,update}=p;
  const allCards = rows(d.cards),
    selected: string[] | null = Array.isArray(state.studyIds)
      ? state.studyIds
      : null,
    original = allCards.filter(
      (c) =>
        (selected === null || selected.includes(c.id)) &&
        (!state.reviewOnly ||
          !Array.isArray(state.known) ||
          !state.known.includes(c.id)),
    ),
    index = clampIndex(state.index, original.length),
    [flipped, setFlipped] = useState(false),
    [zoom, setZoom] = useState(1),
    [selectedView,setSelectedView]=useState(false),
    known = Array.isArray(state.known)
      ? state.known.filter((id: string) => allCards.some((c) => c.id === id))
      : [],
    order = Array.isArray(state.cardOrder) ? state.cardOrder : [],
    cards = useMemo(
      () =>
        order.length === original.length &&
        new Set(order).size === original.length &&
        order.every((id: string) => original.some((c) => c.id === id))
          ? order.map((id: string) => original.find((c) => c.id === id)!)
          : original,
      [JSON.stringify(original), JSON.stringify(order)],
    ),
    card = cards[index];
  const artworkMode=visualArtworkMode(m,d),nativeCtx=useContext(NativeViewContext),classController=useContext(ClassroomControllerContext),controller=classController||nativeCtx?.controller;
  const gallery=!artworkMode&&(engine==="gallery"||engine==="lightbox"),activeAsset=asset(m,flipped&&card?.backAssetId?card.backAssetId:card?.assetId),isPdf=activeAsset?.mime==="application/pdf",cardSelected=!gallery||selectedView;
  useNativeView({enabled:!artworkMode&&cardSelected&&!isPdf,identity:String(card?.id)+":"+flipped,format:displayFormat(activeAsset?.mime),zoom:card&&d.allowZoom!==false?zoom:undefined,min:.25,max:3,step:delta=>setZoom(v=>Math.max(.25,Math.min(3,v+delta))),fit:card&&d.allowZoom!==false?()=>setZoom(1):undefined});
  useEffect(()=>{if(controller&&!controller.active&&gallery)setSelectedView(false)},[controller?.active,gallery]);
  useEffect(() => {
    if (d.shuffle === true && !order.length && original.length) {
      const ids = original.map((c) => c.id);
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ids[i], ids[j]] = [ids[j], ids[i]];
      }
      update({ cardOrder: ids });
    }
  }, [d.shuffle, original.length, order.length]);
  useEffect(() => {
    setFlipped(false);
    setZoom(1);
  }, [index,card?.id]);
  function select(i: number) {
    setFlipped(false);
    update({ index: i });
  }
  if (!card)
    return (
      <>
        <Button
          onClick={() =>
            update({
              studyIds: null,
              reviewOnly: false,
              index: 0,
              cardOrder: [],
            })
          }
        >
          {j("all", locale)}
        </Button>
        <Empty locale={locale} />
      </>
    );
  const canTurn =
      engine === "study" &&
      (asset(m, card.backAssetId, "image/") || str(card.back)),
    content = (
      <div
        className={s.studyCard} data-kf-r4-visual
        style={{ "--card-zoom": zoom } as React.CSSProperties}
      >
        <div>
          <Source
            m={m}
            id={flipped && card.backAssetId ? card.backAssetId : card.assetId}
            primaryView={isPdf&&cardSelected&&!artworkMode}
            allowZoom={d.allowZoom!==false}
            alt={local(card, "alt", locale) || local(card, "title", locale)}
          />
          <h2>{local(card, "title", locale)}</h2>
          <p>{local(card, flipped ? "back" : "front", locale)}</p>
        </div>
      </div>
    );
  return (
    <div className={s.cardAtelier}>
      {d.kidflixPractice !== false ? (
        <details className={s.disclosure} data-kidflix-view-tools>
          <summary>{j("subset", locale)}</summary>
          <div className={s.controls}>
            <Button
              aria-pressed={!state.reviewOnly}
              onClick={() =>
                update({ reviewOnly: false, index: 0, cardOrder: [] })
              }
            >
              {j("all", locale)}
            </Button>
            <Button
              aria-pressed={state.reviewOnly === true}
              onClick={() =>
                update({ reviewOnly: true, index: 0, cardOrder: [] })
              }
            >
              {j("review", locale)}
            </Button>
            <Button
              onClick={() => {
                const ids = original.map((c) => c.id);
                for (let i = ids.length - 1; i > 0; i--) {
                  const n = Math.floor(Math.random() * (i + 1));
                  [ids[i], ids[n]] = [ids[n], ids[i]];
                }
                update({ cardOrder: ids, index: 0 });
              }}
            >
              {j("shuffle", locale)}
            </Button>
          </div>
          <div className={s.controls}>
            {allCards.map((c) => (
              <label key={c.id}>
                <input
                  type="checkbox"
                  checked={selected === null || selected.includes(c.id)}
                  onChange={(e) => {
                    let ids =
                      selected !== null
                        ? [...selected]
                        : allCards.map((x) => x.id);
                    ids = e.target.checked
                      ? [...new Set([...ids, c.id])]
                      : ids.filter((id) => id !== c.id);
                    update({
                      studyIds: ids.length ? ids : [],
                      index: 0,
                      cardOrder: [],
                    });
                  }}
                />
                {local(c, "title", locale)}
              </label>
            ))}
          </div>
        </details>
      ) : null}
      {artworkMode ? (
        <>
          <VisualArtwork p={p} cards={cards} index={index} select={select}/>
          {engine === "study" ? (
            <div className={s.controls}>
              <Button icon="Check" onClick={()=>{
                const next=known.includes(card.id)?known.filter((id:string)=>id!==card.id):[...known,card.id];
                update({known:next,complete:next.length===allCards.length});
              }}>{t(known.includes(card.id)?"unlearn":"learned",locale)}</Button>
              <Progress value={known.filter((id:string)=>cards.some(c=>c.id===id)).length/cards.length*100} label={known.length+" / "+allCards.length+" "+t("marked",locale)}/>
            </div>
          ):null}
        </>
      ) : gallery && !selectedView ? (
        <div
          className={s.visualGrid}
          style={{ "--columns": d.columns || 3 } as React.CSSProperties}
        >
          {cards.map((c, i) => (
            <button
              key={c.id}
              onClick={() => {
                select(i);
                setSelectedView(true);
                if(controller&&!controller.active)void controller.open(false).then(ok=>{if(!ok)setSelectedView(false)});
              }}
            >
              {asset(m,c.assetId)?.mime==="application/pdf"?<span className={s.pdfGalleryTile}>PDF</span>:<Source m={m} id={c.assetId} alt={local(c,"alt",locale)||local(c,"title",locale)}/>}
              <strong>{local(c, "title", locale)}</strong>
              <span>{local(c, "front", locale)}</span>
            </button>
          ))}
        </div>
      ) : (
        <>
          <Pager
            index={index}
            count={cards.length}
            locale={locale}
            onChange={select}
          />
          {content}
          <div className={s.controls}>
            {gallery?<Button onClick={()=>setSelectedView(false)}>{t("close",locale)}</Button>:null}
            {canTurn ? (
              <Button
                primary
                icon="RotateCcw"
                aria-pressed={flipped}
                onClick={() => setFlipped((v) => !v)}
              >
                {t("turn", locale)}
              </Button>
            ) : null}
            {engine === "study" ? (
              <Button
                icon="Check"
                onClick={() => {
                  const next = known.includes(card.id)
                    ? known.filter((id: string) => id !== card.id)
                    : [...known, card.id];
                  update({
                    known: next,
                    complete: next.length === allCards.length,
                  });
                }}
              >
                {t(known.includes(card.id) ? "unlearn" : "learned", locale)}
              </Button>
            ) : null}
          </div>
          {engine === "study" ? (
            <Progress
              value={
                (known.filter((id: string) => cards.some((c) => c.id === id))
                  .length /
                  cards.length) *
                100
              }
              label={
                known.filter((id: string) => cards.some((c) => c.id === id))
                  .length +
                " / " +
                cards.length +
                " " +
                t("marked", locale)
              }
            />
          ) : null}
        </>
      )}
      {!artworkMode?<VisualCollectionActions p={p} activeId={flipped&&card.backAssetId?card.backAssetId:card.assetId}/>:null}

    </div>
  );
}
