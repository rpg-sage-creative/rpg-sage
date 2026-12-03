import { DdbRepo, LocalContainerDdbClientConfig, type DdbTable, type TableNameParser } from "@rsc-utils/aws-utils";
import type { Snowflake, UUID } from "@rsc-utils/id-utils";
import type { Optional } from "@rsc-utils/type-utils";
import { objectTypeToTableName, type CacheItemObjectType } from "../types.js";

let ddbRepo: Optional<DdbRepo>;

export function destroyDdbRepo(): void {
	ddbRepo?.destroy();
	ddbRepo = null;
}

type RepoId = Snowflake | UUID;
type RepoItem<Id extends RepoId = Snowflake> = { id:Id; objectType:string; };

export function getDdbTable<
	Id extends RepoId = RepoId,
	Item extends RepoItem<Id> = RepoItem<Id>,
>(
	objectType: CacheItemObjectType,
): DdbTable<Id, Item> {

	ddbRepo ??= new DdbRepo(LocalContainerDdbClientConfig, {
		tableNameParser: objectTypeToTableName as TableNameParser
	});
	return ddbRepo.for(objectType);

}