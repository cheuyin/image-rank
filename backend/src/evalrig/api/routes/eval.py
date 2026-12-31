"""Blind-eval pairs and votes: create pairs, list open ones, record votes."""

from fastapi import APIRouter, HTTPException, Request, Response

from evalrig.api.schemas import (
    EvalPairCreateRequest,
    EvalPairResponse,
    EvalPairsFromRunRequest,
    EvalRevealSide,
    EvalSideResponse,
    EvalVoteRequest,
    EvalVoteResponse,
)
from evalrig.services.eval_service import (
    EvalPairRecord,
    EvalSideRecord,
    GenerationNotFoundError,
    PairNotFoundError,
    PairValidationError,
    RunNotFoundError,
    VoteLockedError,
    VoteRecord,
)

router = APIRouter(tags=["eval"])


def _side_response(side: EvalSideRecord) -> EvalSideResponse:
    return EvalSideResponse(
        generation_id=side.generation_id,
        image_url=f"/api/images/{side.image_filename}",
        width=side.width,
        height=side.height,
        resolution=side.resolution,
        run_id=side.run_id,
    )


def _pair_response(record: EvalPairRecord) -> EvalPairResponse:
    return EvalPairResponse(
        id=record.id,
        prompt_text=record.prompt_text,
        prompt_tag=record.prompt_tag,
        aspect_ratio=record.aspect_ratio,
        left=_side_response(record.left),
        right=_side_response(record.right),
    )


def _reveal_side(side: EvalSideRecord) -> EvalRevealSide:
    return EvalRevealSide(
        model_slug=side.model_slug,
        provider_name=side.provider_name,
        cost_usd=side.cost_usd,
    )


def _vote_response(record: VoteRecord) -> EvalVoteResponse:
    return EvalVoteResponse(
        pair_id=record.pair_id,
        vote=record.vote,
        reason_codes=record.reason_codes,
        note=record.note,
        left=_reveal_side(record.left),
        right=_reveal_side(record.right),
    )


@router.post("/eval/pairs", response_model=EvalPairResponse, status_code=201)
async def create_pair(payload: EvalPairCreateRequest, request: Request) -> EvalPairResponse:
    try:
        record = request.app.state.eval_service.create_pair(
            payload.generation_a_id, payload.generation_b_id
        )
    except GenerationNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except PairValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return _pair_response(record)


@router.post("/eval/pairs/from-run", response_model=list[EvalPairResponse], status_code=201)
async def create_pairs_from_run(
    payload: EvalPairsFromRunRequest, request: Request
) -> list[EvalPairResponse]:
    try:
        records = request.app.state.eval_service.create_pairs_for_run(
            payload.run_id,
            max_pairs_per_generation=payload.max_pairs_per_generation,
        )
    except RunNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return [_pair_response(r) for r in records]


@router.get("/eval/pairs", response_model=list[EvalPairResponse])
async def list_open_pairs(request: Request, limit: int = 100) -> list[EvalPairResponse]:
    records = request.app.state.eval_service.list_open_pairs(limit=limit)
    return [_pair_response(r) for r in records]


@router.post("/eval/pairs/{pair_id}/votes", response_model=EvalVoteResponse)
async def record_vote(
    pair_id: str, payload: EvalVoteRequest, request: Request
) -> EvalVoteResponse:
    try:
        record = request.app.state.eval_service.record_vote(
            pair_id, payload.vote, payload.reason_codes, payload.note
        )
    except PairNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except PairValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except VoteLockedError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return _vote_response(record)


@router.post("/eval/pairs/{pair_id}/void", status_code=204)
async def void_pair(pair_id: str, request: Request) -> Response:
    try:
        request.app.state.eval_service.void_pair(pair_id)
    except PairNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return Response(status_code=204)


@router.delete("/eval/pairs/{pair_id}/votes", status_code=204)
async def delete_vote(pair_id: str, request: Request) -> Response:
    try:
        request.app.state.eval_service.delete_vote(pair_id)
    except PairNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return Response(status_code=204)
