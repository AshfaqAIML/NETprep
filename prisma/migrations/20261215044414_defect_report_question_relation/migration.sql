-- AddForeignKey
ALTER TABLE "QuestionDefectReport" ADD CONSTRAINT "QuestionDefectReport_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE;
