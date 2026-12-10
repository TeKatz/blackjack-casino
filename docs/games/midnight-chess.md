# Midnight Chess

Offline single-player chess in the Chill Lounge. Choose Easy, Normal, Hard or Expert; the human plays White. Continue resumes the last unfinished match, including pending Black turns, after exiting the application. Starting a new match while one is unfinished requires confirmation and records a resignation.

## Rules and presentation

Native C# owns legal move generation, check, checkmate, stalemate, all promotions, castling, en passant, repetition (threefold claim / fivefold automatic), 50-move claims, 75-move automatic draws and standard insufficient-material detection. SAN move history, captured pieces and legal targets come from authoritative state. The offline AI uses bounded material/position search with progressively higher depth and node limits; the difficulty labels are not calibrated Elo ratings. No clocks or wagering.

React renders a fixed 64-square board and custom SVG pieces, with last-move, check and selection highlights, promotion and resignation dialogs and a terminal result panel. Motion respects the Lounge animation preference and reduced motion. Full HD and QHD are geometry-test targets; manual visual acceptance and AI balancing remain separate.

## Progression

The profile stores the active game and terminal result receipt in the same journaled aggregate as career statistics and Lounge Mastery. Each completed game is recorded once. Win awards are 40 / 90 / 180 / 320 MP from Easy through Expert; losses and draws do not award MP. Initial rates are design values subject to playtesting. Twenty central challenges track finished games, wins, difficulty wins, checks, castling, promotions, streaks and quick wins; completion and action milestones exclude resignations. Statistics and challenge rewards are profile-local.

## Verification

Core tests cover reference perft counts, checkmate, castling, en passant, promotion and draws, legal AI moves, replay validation and duplicate result prevention. Native WebView2 smoke checks the actual menu, player/AI turns, saving and desktop layout. No external chess engine or network dependency.
