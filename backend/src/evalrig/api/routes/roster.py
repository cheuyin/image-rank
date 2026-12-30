"""Roster league: entries, big labs, suggestions inbox, qualifying approval."""

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request, Response

from evalrig.api.schemas import (
    CatalogModelResponse,
    LabCreateRequest,
    QualifyPreviewResponse,
    RosterEntryResponse,
    RosterProposalResponse,
    RosterResponse,
    RosterSettingsResponse,
    RosterSettingsUpdateRequest,
    RosterSyncResponse,
)
from evalrig.services.roster_service import (
    CatalogModelRecord,
    QualifyPreview,
    RosterConflictError,
    RosterNotFoundError,
    RosterSettingsRecord,
    RosterSyncError,
    RosterValidationError,
)
from evalrig.storage.models import RosterEntryRow, RosterProposalRow

router = APIRouter(tags=["roster"])


def _entry_response(row: RosterEntryRow) -> RosterEntryResponse:
    return RosterEntryResponse(
        id=row.id,
        model_slug=row.model_slug,
        lab=row.lab,
        status=row.status.value,
        seated_at=row.seated_at,
        created_at=row.created_at,
    )


def _proposal_response(row: RosterProposalRow) -> RosterProposalResponse:
    return RosterProposalResponse(
        id=row.id,
        kind=row.kind.value,
        status=row.status.value,
        model_slug=row.model_slug,
        lab=row.lab,
        payload=row.payload_json,
        created_at=row.created_at,
        decided_at=row.decided_at,
    )


def _preview_response(preview: QualifyPreview) -> QualifyPreviewResponse:
    return QualifyPreviewResponse(
        proposal_id=preview.proposal_id,
        model_slug=preview.model_slug,
        champion_slug=preview.champion_slug,
        median_slug=preview.median_slug,
        prompt_ids=preview.prompt_ids,
        prompt_labels=preview.prompt_labels,
        generations=preview.generations,
        est_cost_usd=preview.est_cost_usd,
        expected_votes=preview.expected_votes,
    )


def _settings_response(settings: RosterSettingsRecord) -> RosterSettingsResponse:
    return RosterSettingsResponse(
        target_size=settings.target_size,
        require_2k=settings.require_2k,
        max_price_usd=settings.max_price_usd,
    )


def _catalog_response(record: CatalogModelRecord) -> CatalogModelResponse:
    return CatalogModelResponse(
        id=record.id,
        name=record.name,
        lab=record.lab,
        input_modalities=list(record.input_modalities),
        supported_resolutions=list(record.supported_resolutions),
        supports_2k=record.supports_2k,
        price_2k_usd=record.price_2k_usd,
        is_token_billed=record.is_token_billed,
        roster_status=record.roster_status,
        matches_filter=record.matches_filter,
    )


def _schedule_runs(request: Request, background: BackgroundTasks, run_ids: list[str]) -> None:
    service = request.app.state.generation_service
    for run_id in run_ids:
        background.add_task(service.execute_run, run_id)


@router.get("/roster", response_model=RosterResponse)
async def get_roster(request: Request, background: BackgroundTasks) -> RosterResponse:
    service = request.app.state.roster_service
    _schedule_runs(request, background, service.try_resolve_challengers())
    entries, labs, settings = service.list_roster()
    return RosterResponse(
        entries=[_entry_response(e) for e in entries],
        labs=labs,
        target_size=settings.target_size,
        settings=_settings_response(settings),
    )


@router.patch("/roster/settings", response_model=RosterSettingsResponse)
async def update_roster_settings(
    payload: RosterSettingsUpdateRequest, request: Request
) -> RosterSettingsResponse:
    service = request.app.state.roster_service
    try:
        updated = service.update_settings(
            target_size=payload.target_size,
            require_2k=payload.require_2k,
            max_price_usd=payload.max_price_usd,
            update_max_price="max_price_usd" in payload.model_fields_set,
        )
    except RosterValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return _settings_response(updated)


@router.get("/roster/catalog", response_model=list[CatalogModelResponse])
async def get_roster_catalog(
    request: Request,
    require_2k: bool | None = None,
    max_price_usd: float | None = None,
    uncapped: bool = False,
) -> list[CatalogModelResponse]:
    service = request.app.state.roster_service
    override_price = uncapped or max_price_usd is not None
    try:
        records = await service.browse_catalog(
            require_2k=require_2k,
            max_price_usd=None if uncapped else max_price_usd,
            override_max_price=override_price,
        )
    except RosterSyncError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return [_catalog_response(r) for r in records]


@router.post("/roster/refresh", response_model=RosterSyncResponse)
async def refresh_roster(request: Request, background: BackgroundTasks) -> RosterSyncResponse:
    service = request.app.state.roster_service
    try:
        result = await service.sync_catalog()
    except RosterSyncError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    _schedule_runs(request, background, service.try_resolve_challengers())
    return RosterSyncResponse(
        discovered=result.discovered,
        proposals_created=result.proposals_created,
        retired=result.retired,
    )


@router.get("/roster/proposals", response_model=list[RosterProposalResponse])
async def list_proposals(
    request: Request, background: BackgroundTasks
) -> list[RosterProposalResponse]:
    service = request.app.state.roster_service
    _schedule_runs(request, background, service.try_resolve_challengers())
    return [_proposal_response(p) for p in service.list_proposals()]


@router.post("/roster/labs", status_code=201)
async def add_lab(payload: LabCreateRequest, request: Request) -> dict:
    try:
        request.app.state.roster_service.add_lab(payload.lab)
    except RosterValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return {"lab": payload.lab.strip().lower()}


@router.delete("/roster/labs/{lab}", status_code=204)
async def remove_lab(lab: str, request: Request) -> Response:
    try:
        request.app.state.roster_service.remove_lab(lab)
    except RosterNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return Response(status_code=204)


@router.get("/roster/proposals/{proposal_id}/preview", response_model=QualifyPreviewResponse)
async def preview_qualify(proposal_id: str, request: Request) -> QualifyPreviewResponse:
    try:
        preview = await request.app.state.roster_service.preview_qualify(proposal_id)
    except RosterNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except RosterConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except RosterValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return _preview_response(preview)


@router.post("/roster/proposals/{proposal_id}/approve", response_model=RosterProposalResponse)
async def approve_qualify(
    proposal_id: str, request: Request, background: BackgroundTasks
) -> RosterProposalResponse:
    service = request.app.state.roster_service
    try:
        run_ids = service.approve_qualify(proposal_id)
    except RosterNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except RosterConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except RosterValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    _schedule_runs(request, background, run_ids)
    proposals = {p.id: p for p in service.list_proposals(limit=500)}
    proposal = proposals.get(proposal_id)
    if proposal is None:  # pragma: no cover - approve just saved it
        raise HTTPException(status_code=404, detail="proposal not found after approval")
    return _proposal_response(proposal)


@router.post("/roster/proposals/{proposal_id}/dismiss", response_model=RosterProposalResponse)
async def dismiss_proposal(proposal_id: str, request: Request) -> RosterProposalResponse:
    service = request.app.state.roster_service
    try:
        service.dismiss_proposal(proposal_id)
    except RosterNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except RosterConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    proposals = {p.id: p for p in service.list_proposals(limit=500)}
    proposal = proposals.get(proposal_id)
    if proposal is None:  # pragma: no cover
        raise HTTPException(status_code=404, detail="proposal not found after dismissal")
    return _proposal_response(proposal)
