import { BadRequestException } from '@nestjs/common';
import { cleanVehicleNo } from '../calc/receipt-calc';
import { norm, normOrNull } from './text';

/** The header fields that an issue slip and a return slip have in common. */
interface SlipHeaderInput {
  location?: string;
  towerName?: string;
  area?: string;
  requestedBy: string;
  contractorName: string;
  receiverName?: string;
  vehicleMachineNo?: string;
  remarks?: string;
}

interface SavedSlipHeader {
  location: string | null;
  towerName: string | null;
  area: string | null;
  vehicleMachineNo: string | null;
}

/**
 * Checks and cleans the header of a slip. `existing` is the saved slip when editing:
 * old slips may have empty fields that are required today, and those may stay empty.
 */
export function buildSlipHeader(
  dto: SlipHeaderInput,
  siteName: string,
  existing?: SavedSlipHeader,
) {
  const towerName = normOrNull(dto.towerName);
  const area = normOrNull(dto.area);

  const isTowerRequired = !existing || !!existing.towerName;
  if (!towerName && isTowerRequired) throw new BadRequestException('Enter the tower name');

  const isAreaRequired = !existing || !!existing.area;
  if (!area && isAreaRequired) throw new BadRequestException('Enter the area / cluster');

  const isLocationEmptyOnOldSlip = !!existing && !existing.location;
  const defaultLocation = isLocationEmptyOnOldSlip ? null : siteName;

  return {
    location: normOrNull(dto.location) ?? defaultLocation,
    towerName,
    area,
    requestedBy: norm(dto.requestedBy),
    contractorName: norm(dto.contractorName),
    receiverName: normOrNull(dto.receiverName),
    vehicleMachineNo: vehicleNoToSave(dto.vehicleMachineNo, existing?.vehicleMachineNo),
    remarks: dto.remarks?.trim() || null,
  };
}

/**
 * An old vehicle number that was not changed stays as it is; a new one is cleaned ("hr 55-1234" ->
 * "HR551234").
 */
function vehicleNoToSave(typed: string | undefined, saved: string | null | undefined) {
  if (saved && norm(typed) === saved) return saved;
  return typed ? cleanVehicleNo(typed) : null;
}
