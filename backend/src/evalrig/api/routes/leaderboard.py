"""GET /api/leaderboard: Bradley-Terry rankings from decided blind votes."""

from fastapi import APIRouter, Request

from evalrig.api.schemas import (
    CategoryStandingResponse,
    LeaderboardEntryResponse,
    LeaderboardResponse,
)
from evalrig.services.stats_service import Leaderboard

router = APIRouter(tags=["leaderboard"])


def _leaderboard_response(board: Leaderboard) -> LeaderboardResponse:
    return LeaderboardResponse(
        entries=[
            LeaderboardEntryResponse(
                model_slug=entry.model_slug,
                provider_name=entry.provider_name,
                elo=entry.elo,
                win_rate=entry.win_rate,
                pairs_rated=entry.pairs_rated,
                rated_images=entry.rated_images,
                avg_cost_usd=entry.avg_cost_usd,
                avg_latency_ms=entry.avg_latency_ms,
                categories=[
                    CategoryStandingResponse(
                        category=standing.category,
                        elo=standing.elo,
                        win_rate=standing.win_rate,
                        pairs_rated=standing.pairs_rated,
                        wins=standing.wins,
                        losses=standing.losses,
                        ties=standing.ties,
                    )
                    for standing in entry.categories
                ],
            )
            for entry in board.entries
        ],
        category_pairs=board.category_pairs,
    )


@router.get("/leaderboard", response_model=LeaderboardResponse)
async def get_leaderboard(request: Request) -> LeaderboardResponse:
    board = request.app.state.stats_service.leaderboard()
    return _leaderboard_response(board)
