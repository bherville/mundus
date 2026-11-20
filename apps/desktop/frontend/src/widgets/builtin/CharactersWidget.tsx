import React, { useEffect } from "react";
import { UserRound } from "lucide-react";
import { WidgetRenderProps } from "../types";
import { useCharacterStore } from "../../stores/characterStore";
import { CharacterPortrait } from "../../components/characters/CharacterPortrait";

export const CharactersWidget: React.FC<WidgetRenderProps> = () => {
  const { characters, loading, fetchCharacters, selectCharacter } =
    useCharacterStore();

  useEffect(() => {
    if (characters.length === 0 && !loading) {
      fetchCharacters();
    }
  }, [characters.length, loading, fetchCharacters]);

  const previewChars = characters.slice(0, 4);

  return (
    <div className="space-y-4 flex flex-col justify-between h-full">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <span className="text-xs uppercase font-bold tracking-wider text-eso-stone">
            Character Roster
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-eso-light tabular-nums">
              {characters.length}
            </span>
            <span className="text-xs text-eso-stone">
              {characters.length === 1 ? "Character" : "Characters"}
            </span>
          </div>
        </div>
        <div className="p-2.5 bg-eso-charcoal/50 rounded-lg text-eso-gold">
          <UserRound className="w-5 h-5" />
        </div>
      </div>

      {previewChars.length > 0 ? (
        <div className="flex items-center gap-2 pt-1">
          {previewChars.map((c) => (
            <button
              key={c.key}
              type="button"
              title={`${c.name}${c.class?.name ? ` (${c.class.name})` : ""}`}
              onClick={() => {
                selectCharacter(c.key);
                window.location.hash = "#/characters";
              }}
              className="group focus:outline-none cursor-pointer"
            >
              <CharacterPortrait
                character={c}
                size="sm"
                className="group-hover:border-eso-gold transition-colors"
              />
            </button>
          ))}
          {characters.length > previewChars.length && (
            <span className="text-xs text-eso-stone pl-1">
              +{characters.length - previewChars.length}
            </span>
          )}
        </div>
      ) : (
        <p className="text-xs text-eso-stone">
          No character data scanned yet.
        </p>
      )}

      <div className="pt-2 border-t border-eso-charcoal/40">
        <button
          type="button"
          onClick={() => {
            window.location.hash = "#/characters";
          }}
          className="w-full py-1.5 px-3 bg-eso-charcoal/60 hover:bg-eso-charcoal text-eso-light rounded text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <span>Open Character Showcase &rarr;</span>
        </button>
      </div>
    </div>
  );
};
