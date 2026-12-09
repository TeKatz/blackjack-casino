# Texas Hold'em

Texas Hold'em has a dedicated native WebView2 route (poker.html) with the normal route veil, fullscreen support and return to lobby. It is not a lobby panel. The existing native C# engine owns all card draws, opponent choices, rules, chips, balance changes and durable table state.

Select cash game, Sit & Go or turbo tournament, 2/6/9 seats, an affordable buy-in and one of four AI difficulties. The table shows the dealer, public bet and action badges, community cards, current street, pot, stack and player hand rank when enough cards exist. Opponent cards and ranks remain hidden until an eligible showdown. The public action feed displays actual native actions, street changes and payouts, without hidden cards. Cashout and continuation rules are unchanged. Returning to the lobby retains the table.

The responsive room scales cards, typography, table and controls using the viewport. CSS card/chip artwork is original presentation and requires no new image assets. Motion settings suppress card-reveal animation. Regression tests exercise table selection, 2/6/9-player geometry, fold and cashout at Full HD and QHD. Manual visual acceptance remains separate.

Fifty bilingual permanent challenges cover completed hands, wins, finished tournaments, tournament wins, best hand payout, showdown wins, cash and tournament hands, nine winning showdown ranks and expert wins. Existing saved career totals count; new breakdowns are tracked only from recorded eligible hands. New pot-win metrics exclude uncalled excess refunds. Claims use the existing central progression system.

Native accepted commands trigger the existing card-deal, chip and result sound cues, respecting the current sound setting. Rejected commands do not produce success sounds.
