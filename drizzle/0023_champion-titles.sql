ALTER TABLE "champion_card_dismissals" ADD COLUMN "title" text DEFAULT 'season' NOT NULL;--> statement-breakpoint
ALTER TABLE "champion_sheet_views" ADD COLUMN "title" text DEFAULT 'season' NOT NULL;--> statement-breakpoint
ALTER TABLE "champion_card_dismissals" DROP CONSTRAINT "champion_card_dismissals_member_id_group_id_season_id_pk";--> statement-breakpoint
ALTER TABLE "champion_sheet_views" DROP CONSTRAINT "champion_sheet_views_member_id_group_id_season_id_pk";--> statement-breakpoint
ALTER TABLE "champion_card_dismissals" ADD CONSTRAINT "champion_card_dismissals_member_id_group_id_season_id_title_pk" PRIMARY KEY("member_id","group_id","season_id","title");--> statement-breakpoint
ALTER TABLE "champion_sheet_views" ADD CONSTRAINT "champion_sheet_views_member_id_group_id_season_id_title_pk" PRIMARY KEY("member_id","group_id","season_id","title");
